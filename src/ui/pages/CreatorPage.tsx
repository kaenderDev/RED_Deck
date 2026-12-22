import { useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Dices,
  Layers,
  Search,
  Shield,
  Sliders,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  COMPENDIUM,
  createEmptyLifepathState,
  GENERAL_LIFEPATH_FIELDS,
  getRoleByName,
  ROLE_LIFEPATH_FIELDS,
  serializeLifepathToRecords,
  type LifepathState,
  type SkillCategory,
} from '@data/index';
import { LifepathEditor } from '@ui/components/LifepathEditor';
import { ALL_ROLE_NAMES, type RoleName } from '@db/index';
import {
  COMPLETE_PACKAGE_FASHION_BUDGET,
  COMPLETE_PACKAGE_GEAR_BUDGET,
  COMPLETE_PACKAGE_SKILL_BUDGET,
  COMPLETE_PACKAGE_STAT_BUDGET,
  computeCharacterDerived,
  CREATION_BASIC_SKILL_MIN,
  CREATION_SKILL_MAX,
  CREATION_STAT_MAX,
  CREATION_STAT_MIN,
  getBaselineSkills,
  isCreationStatsValid,
  ROLE_STARTER_PACKAGES,
  rollEdgerunnerStatsForRole,
  SETTING_INFO,
  STAT_DEFINITIONS,
  STAT_KEYS,
  TEMPLATE_STARTING_EUROBUCKS,
  validateCompletePackageStats,
  validateCreationBudgets,
  validateCreationSkills,
  type CreationMethod,
  type StatBlock,
  type StatKey,
} from '@rules/index';
import { useDatabase } from '@ui/context/DatabaseContext';

type WizardStep = 0 | 1 | 2 | 3 | 4 | 5;
type GearPickerTab = 'weapons' | 'armors' | 'cyberware' | 'gear' | 'fashion';

interface FashionPreset {
  id: string;
  name: string;
  cost: number;
  description: string;
}

const FASHION_PRESETS: FashionPreset[] = [
  { id: 'fash-generic-chic', name: 'Generic Chic (Conjunto)', cost: 100, description: 'Roupas urbanas versáteis do dia a dia.' },
  { id: 'fash-gang-colors', name: 'Gang Colors (Jaqueta & Estilo)', cost: 100, description: 'Visual marcante das ruas de Night City.' },
  { id: 'fash-leisurewear', name: 'Leisurewear / Streetwear', cost: 200, description: 'Conforto atlético e estilo neon moderno.' },
  { id: 'fash-nomad-leathers', name: 'Nomad Leathers', cost: 200, description: 'Couro pesado das estradas e Badlands.' },
  { id: 'fash-urban-flash', name: 'Urban Flash (Techwear)', cost: 300, description: 'Tecidos luminosos, visores e corte futurista.' },
  { id: 'fash-businesswear', name: 'Businesswear Corporativo', cost: 400, description: 'Terno de corte impecável para reuniões corpo.' },
  { id: 'fash-high-fashion', name: 'High Fashion / Neo-Kitsch', cost: 600, description: 'Peça de grife para clubes VIP e Afterlife.' },
];

const WIZARD_STEPS: Array<{ id: WizardStep; label: string }> = [
  { id: 0, label: '1. Método & Perfil' },
  { id: 1, label: '2. Atributos' },
  { id: 2, label: '3. Perícias' },
  { id: 3, label: '4. Equipamento' },
  { id: 4, label: '5. Lifepath' },
  { id: 5, label: '6. Revisão' },
];

const METHOD_CARDS: Array<{
  id: CreationMethod;
  title: string;
  badge: string;
  description: string;
}> = [
  {
    id: 'streetrat',
    title: 'Streetrat',
    badge: 'Rápido',
    description: 'Pacote pronto da Role com atributos, perícias e equipamentos balanceados.',
  },
  {
    id: 'edgerunner',
    title: 'Edgerunner',
    badge: 'Tabelas',
    description: 'Role os STATs na tabela oficial da Role (1d10) e ajuste perícias e itens.',
  },
  {
    id: 'complete_package',
    title: 'Complete Package',
    badge: 'Customizado',
    description: 'Distribua manualmente 62 pts de STAT, 86 pts de Perícia e 2.550 eb + 800 eb de estilo.',
  },
  {
    id: 'pregen',
    title: 'Pré-Gerados',
    badge: '6 Fichas',
    description: 'Escolha um Edgerunner pronto de 2077 e personalize antes de salvar.',
  },
];

function cloneRoleLoadout(role: RoleName) {
  const pkg = ROLE_STARTER_PACKAGES[role];
  return {
    stats: { ...pkg.stats },
    skills: { ...pkg.skillLevels },
    weaponIds: [...pkg.weaponIds],
    armorIds: [...pkg.armorIds],
    cyberwareIds: [...pkg.cyberwareIds],
    gearIds: [...pkg.gearIds],
  };
}

export function CreatorPage() {
  const navigate = useNavigate();
  const { store, ready, revision, notifyMutation } = useDatabase();

  const initialLoadout = useMemo(() => cloneRoleLoadout('Solo'), []);

  const [step, setStep] = useState<WizardStep>(0);
  const [method, setMethod] = useState<CreationMethod>('streetrat');
  const [handle, setHandle] = useState('');
  const [realName, setRealName] = useState('');
  const [role, setRole] = useState<RoleName>('Solo');
  const [campaignId, setCampaignId] = useState('');
  const [includeFreeNeuroport, setIncludeFreeNeuroport] = useState(true);
  const [selectedPregenId, setSelectedPregenId] = useState<string | null>(null);

  const [stats, setStats] = useState<Record<StatKey, number>>(initialLoadout.stats);
  const [skills, setSkills] = useState<Record<string, number>>(initialLoadout.skills);
  const [weaponIds, setWeaponIds] = useState<string[]>(initialLoadout.weaponIds);
  const [armorIds, setArmorIds] = useState<string[]>(initialLoadout.armorIds);
  const [cyberwareIds, setCyberwareIds] = useState<string[]>(initialLoadout.cyberwareIds);
  const [gearIds, setGearIds] = useState<string[]>(initialLoadout.gearIds);
  const [fashionIds, setFashionIds] = useState<string[]>(['fash-urban-flash']);
  const [lifepath, setLifepath] = useState<LifepathState>(() => createEmptyLifepathState('Solo'));

  // Filters inside Steps 3 & 4
  const [skillQuery, setSkillQuery] = useState('');
  const [skillCategory, setSkillCategory] = useState<SkillCategory | 'all'>('all');
  const [trainedOnly, setTrainedOnly] = useState(false);
  const [gearTab, setGearTab] = useState<GearPickerTab>('weapons');
  const [gearQuery, setGearQuery] = useState('');

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const campaigns = useMemo(() => {
    void revision;
    return ready ? store.campaigns.list() : [];
  }, [ready, revision, store]);

  const roleDef = useMemo(() => getRoleByName(role), [role]);

  const weaponMap = useMemo(() => new Map(COMPENDIUM.weapons.map((w) => [w.id, w])), []);
  const armorMap = useMemo(() => new Map(COMPENDIUM.armors.map((a) => [a.id, a])), []);
  const cyberwareMap = useMemo(() => new Map(COMPENDIUM.cyberware.map((c) => [c.id, c])), []);
  const gearMap = useMemo(() => new Map(COMPENDIUM.gear.map((g) => [g.id, g])), []);
  const fashionMap = useMemo(() => new Map(FASHION_PRESETS.map((f) => [f.id, f])), []);

  const selectableCyberware = useMemo(
    () => COMPENDIUM.cyberware.filter((c) => c.id !== 'cemk-neuroport'),
    [],
  );

  // Derived rules & validations
  const statValidation = useMemo(() => validateCompletePackageStats(stats), [stats]);
  const skillValidation = useMemo(() => validateCreationSkills(skills), [skills]);

  const { gearSpent, fashionSpent, extraHumanityLoss } = useMemo(() => {
    let gCost = 0;
    let hl = 0;
    for (const id of weaponIds) gCost += weaponMap.get(id)?.cost ?? 0;
    for (const id of armorIds) gCost += armorMap.get(id)?.cost ?? 0;
    for (const id of gearIds) gCost += gearMap.get(id)?.cost ?? 0;
    for (const id of cyberwareIds) {
      const cw = cyberwareMap.get(id);
      if (cw) {
        gCost += cw.cost;
        hl += cw.humanityLossAverage;
      }
    }

    let fCost = 0;
    for (const id of fashionIds) fCost += fashionMap.get(id)?.cost ?? 0;

    return { gearSpent: gCost, fashionSpent: fCost, extraHumanityLoss: hl };
  }, [weaponIds, armorIds, gearIds, cyberwareIds, fashionIds, weaponMap, armorMap, gearMap, cyberwareMap, fashionMap]);

  const budgetValidation = useMemo(
    () => validateCreationBudgets(gearSpent, fashionSpent),
    [gearSpent, fashionSpent],
  );

  const statBlock: StatBlock = useMemo(() => {
    const block = {} as StatBlock;
    for (const key of STAT_KEYS) {
      block[key] = { baseValue: stats[key], tempModifier: 0 };
    }
    return block;
  }, [stats]);

  const derived = useMemo(() => {
    const cwInputs = [
      ...(includeFreeNeuroport
        ? [{ category: 'neuralware', isBorgware: false, isFreeCreation: true, installed: true, maxHumanityPenalty: 0 }]
        : []),
      ...cyberwareIds
        .map((id) => cyberwareMap.get(id))
        .filter((cw): cw is NonNullable<typeof cw> => Boolean(cw))
        .map((cw) => ({
          category: cw.category,
          isBorgware: cw.isBorgware,
          isFreeCreation: false,
          installed: true,
          maxHumanityPenalty: cw.maxHumanityPenalty,
        })),
    ];

    const baseHumanity = stats.EMP * 10;
    return computeCharacterDerived({
      stats: statBlock,
      currentHp: 999,
      currentHumanity: baseHumanity - extraHumanityLoss,
      cyberware: cwInputs,
    });
  }, [statBlock, stats.EMP, extraHumanityLoss, includeFreeNeuroport, cyberwareIds, cyberwareMap]);

  const startingEurobucks =
    method === 'complete_package'
      ? Math.max(0, budgetValidation.gearRemaining)
      : TEMPLATE_STARTING_EUROBUCKS;

  const isStatsOk = isCreationStatsValid(method, stats);
  const isSkillsOk = method === 'complete_package' ? skillValidation.isValid : skillValidation.overMaxSkills.length === 0;
  const isBudgetOk = method === 'complete_package' ? budgetValidation.isValid : true;
  const canSave = Boolean(ready && handle.trim() && isStatsOk && isSkillsOk && isBudgetOk && !saving);

  function applyRoleDefaults(nextRole: RoleName, nextMethod: CreationMethod) {
    const pkg = cloneRoleLoadout(nextRole);
    setRole(nextRole);
    setLifepath((prev) => {
      const nextRoleFields: Record<string, string> = {};
      for (const f of ROLE_LIFEPATH_FIELDS[nextRole]) {
        nextRoleFields[f.key] = prev.roleFields[f.key] ?? '';
      }
      return { ...prev, roleFields: nextRoleFields };
    });
    setStats(nextMethod === 'edgerunner' ? rollEdgerunnerStatsForRole(nextRole) : pkg.stats);
    setSkills(nextMethod === 'complete_package' ? getBaselineSkills() : pkg.skills);
    if (nextMethod === 'complete_package') {
      setWeaponIds([]);
      setArmorIds(['armor-light-armorjack']);
      setCyberwareIds([]);
      setGearIds(['gear-agent']);
    } else {
      setWeaponIds(pkg.weaponIds);
      setArmorIds(pkg.armorIds);
      setCyberwareIds(pkg.cyberwareIds);
      setGearIds(pkg.gearIds);
    }
  }

  function handleSelectMethod(nextMethod: CreationMethod) {
    setMethod(nextMethod);
    setSelectedPregenId(null);
    if (nextMethod !== 'pregen') {
      applyRoleDefaults(role, nextMethod);
    }
  }

  function handleSelectRole(nextRole: RoleName) {
    setSelectedPregenId(null);
    applyRoleDefaults(nextRole, method);
  }

  function handleSelectPregen(templateId: string) {
    const tpl = COMPENDIUM.pregenTemplates.find((t) => t.id === templateId);
    if (!tpl) return;
    const pkg = cloneRoleLoadout(tpl.role);
    setMethod('pregen');
    setSelectedPregenId(tpl.id);
    setHandle(tpl.handle);
    setRealName(tpl.realName);
    setRole(tpl.role);
    setStats({ ...tpl.stats });
    setSkills(pkg.skills);
    setWeaponIds(pkg.weaponIds);
    setArmorIds(pkg.armorIds);
    setCyberwareIds(pkg.cyberwareIds);
    setGearIds(pkg.gearIds);
    setIncludeFreeNeuroport(true);
    setLifepath(createEmptyLifepathState(tpl.role));
  }

  function adjustStat(key: StatKey, delta: number) {
    setStats((prev) => ({
      ...prev,
      [key]: Math.max(CREATION_STAT_MIN, Math.min(CREATION_STAT_MAX, prev[key] + delta)),
    }));
  }

  function rollSingleStat(key: StatKey) {
    const table = ROLE_STARTER_PACKAGES[role].edgerunnerTable[key];
    const value = table[Math.floor(Math.random() * 10)];
    setStats((prev) => ({ ...prev, [key]: value }));
  }

  function adjustSkill(skillId: string, delta: number, isBasic: boolean) {
    setSkills((prev) => {
      const current = prev[skillId] ?? 0;
      const min = isBasic ? CREATION_BASIC_SKILL_MIN : 0;
      const next = Math.max(min, Math.min(CREATION_SKILL_MAX, current + delta));
      return { ...prev, [skillId]: next };
    });
  }

  function toggleSelection(list: string[], setter: (next: string[]) => void, id: string) {
    if (list.includes(id)) {
      setter(list.filter((item) => item !== id));
    } else {
      setter([...list, id]);
    }
  }

  const filteredSkills = useMemo(() => {
    const q = skillQuery.trim().toLowerCase();
    return COMPENDIUM.skills.filter((s) => {
      if (skillCategory !== 'all' && s.category !== skillCategory) return false;
      if (trainedOnly && (skills[s.id] ?? 0) <= 0) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.stat.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
    });
  }, [skillQuery, skillCategory, trainedOnly, skills]);

  const trainedSkillsSummary = useMemo(
    () =>
      COMPENDIUM.skills
        .filter((s) => (skills[s.id] ?? 0) > 0)
        .map((s) => ({
          ...s,
          level: skills[s.id],
          base: stats[s.stat] + skills[s.id],
        }))
        .sort((a, b) => b.level - a.level || a.name.localeCompare(b.name)),
    [skills, stats],
  );

  async function handleFinishCreation() {
    if (!canSave) return;
    setSaving(true);
    setSaveError(null);

    try {
      const created = await store.characters.create({
        handle: handle.trim(),
        realName: realName.trim(),
        era: '2070s',
        primaryRole: role,
        primaryRoleRank: 4,
        campaignId: campaignId || null,
        stats,
        includeFreeNeuroport,
        eurobucks: startingEurobucks,
      });

      const skillRecords = COMPENDIUM.skills
        .filter((s) => (skills[s.id] ?? 0) > 0)
        .map((s) => ({
          skillId: s.id,
          level: skills[s.id],
          isDoubleCost: s.isDoubleCost,
          tempModifier: 0,
        }));

      const cyberwareRecords = [
        ...created.cyberware.map((existing) => ({
          id: existing.id,
          itemId: existing.itemId,
          name: existing.name,
          category: existing.category,
          era: existing.era,
          isBorgware: existing.isBorgware,
          isFreeCreation: existing.isFreeCreation,
          parentCyberwareId: existing.parentCyberwareId,
          optionSlotsUsed: existing.optionSlotsUsed,
          optionSlotsProvided: existing.optionSlotsProvided,
          humanityLoss: existing.humanityLoss,
          maxHumanityPenalty: existing.maxHumanityPenalty,
          installed: existing.installed,
          details: existing.details,
        })),
        ...cyberwareIds
          .map((id) => cyberwareMap.get(id))
          .filter((cw): cw is NonNullable<typeof cw> => Boolean(cw))
          .map((cw) => ({
            itemId: cw.id,
            name: cw.name,
            category: cw.category,
            era: '2070s' as const,
            isBorgware: cw.isBorgware,
            isFreeCreation: false,
            parentCyberwareId: null,
            optionSlotsUsed: cw.optionSlotsUsed,
            optionSlotsProvided: cw.optionSlotsProvided,
            humanityLoss: cw.humanityLossAverage,
            maxHumanityPenalty: cw.maxHumanityPenalty,
            installed: true,
            details: { install: cw.install, cost: cw.cost },
          })),
      ];

      const itemRecords = [
        ...weaponIds
          .map((id) => weaponMap.get(id))
          .filter((w): w is NonNullable<typeof w> => Boolean(w))
          .map((w) => ({
            itemId: w.id,
            name: w.name,
            itemType: 'weapon' as const,
            era: '2070s' as const,
            quantity: 1,
            equipped: true,
            isHomebrew: false,
            spMax: null,
            spCurrent: null,
            ammoCurrent: w.magazine,
            ammoMax: w.magazine,
            ammoType: w.rebuildClass === 'smart' ? 'Improved Smart' : 'Padrão',
            rebuildType: w.rebuildClass ?? ('none' as const),
            details: { damage: w.damage, rof: w.rof, skillId: w.skillId },
          })),
        ...armorIds
          .map((id) => armorMap.get(id))
          .filter((a): a is NonNullable<typeof a> => Boolean(a))
          .map((a) => ({
            itemId: a.id,
            name: a.name,
            itemType: 'armor' as const,
            era: '2070s' as const,
            quantity: 1,
            equipped: true,
            isHomebrew: false,
            spMax: a.isShield ? (a.shieldHp ?? 10) : a.sp,
            spCurrent: a.isShield ? (a.shieldHp ?? 10) : a.sp,
            ammoCurrent: null,
            ammoMax: null,
            ammoType: null,
            rebuildType: 'none' as const,
            details: { armorPenalty: a.armorPenalty, isShield: Boolean(a.isShield) },
          })),
        ...gearIds
          .map((id) => gearMap.get(id))
          .filter((g): g is NonNullable<typeof g> => Boolean(g))
          .map((g) => ({
            itemId: g.id,
            name: g.name,
            itemType: 'gear' as const,
            era: '2070s' as const,
            quantity: 1,
            equipped: false,
            isHomebrew: false,
            spMax: null,
            spCurrent: null,
            ammoCurrent: null,
            ammoMax: null,
            ammoType: null,
            rebuildType: 'none' as const,
            details: { cost: g.cost },
          })),
        ...fashionIds
          .map((id) => fashionMap.get(id))
          .filter((f): f is NonNullable<typeof f> => Boolean(f))
          .map((f) => ({
            itemId: f.id,
            name: f.name,
            itemType: 'fashion' as const,
            era: '2070s' as const,
            quantity: 1,
            equipped: true,
            isHomebrew: false,
            spMax: null,
            spCurrent: null,
            ammoCurrent: null,
            ammoMax: null,
            ammoType: null,
            rebuildType: 'none' as const,
            details: { cost: f.cost },
          })),
      ];

      await store.characters.update(created.id, {
        currentHp: derived.maxHp,
        currentHumanity: derived.humanity.currentHumanity,
        skills: skillRecords,
        lifepath: serializeLifepathToRecords(lifepath),
        cyberware: cyberwareRecords,
        items: itemRecords,
      });

      notifyMutation();
      navigate(`/character/${created.id}`);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Não foi possível salvar o personagem.');
      setSaving(false);
    }
  }

  return (
    <section>
      <div className="page-header">
        <div>
          <p className="page-eyebrow">{SETTING_INFO.yearLabel}</p>
          <h1 className="page-title">Criador de Personagens</h1>
          <p className="page-subtitle">
            Monte seu Edgerunner passo a passo escolhendo um dos métodos oficiais ou carregue uma
            ficha pré-gerada de 2077.
          </p>
        </div>
      </div>

      <nav className="wizard-stepper" aria-label="Etapas da criação">
        {WIZARD_STEPS.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`wizard-step-btn${step === s.id ? ' active' : ''}${step > s.id ? ' done' : ''}`}
            onClick={() => setStep(s.id)}
          >
            {s.label}
          </button>
        ))}
      </nav>

      {/* Live Derived Preview Strip */}
      <div className="derived-strip" aria-label="Resumo de atributos derivados">
        <div>
          <span>HP Máximo</span>
          <strong>{derived.maxHp}</strong>
        </div>
        <div>
          <span>Ferido Grave</span>
          <strong>{derived.seriouslyWoundedThreshold}</strong>
        </div>
        <div>
          <span>Death Save</span>
          <strong>{derived.deathSave}</strong>
        </div>
        <div>
          <span>Humanidade</span>
          <strong>
            {derived.humanity.currentHumanity}/{derived.humanity.maxHumanity}
          </strong>
        </div>
        <div>
          <span>EMP Efetivo</span>
          <strong>{derived.humanity.effectiveEmp}</strong>
        </div>
        <div>
          <span>Eurobucks</span>
          <strong>{startingEurobucks} eb</strong>
        </div>
      </div>

      {/* STEP 1: Method & Identity */}
      {step === 0 && (
        <div className="compendium-stack">
          <div className="hud-grid">
            {METHOD_CARDS.map((card) => (
              <button
                key={card.id}
                type="button"
                className={`hud-card method-card${method === card.id ? ' selected' : ''}`}
                onClick={() => handleSelectMethod(card.id)}
              >
                <div className="hud-card-header">
                  <span className="hud-card-title">
                    {card.id === 'streetrat' && <Sparkles size={16} aria-hidden="true" />}
                    {card.id === 'edgerunner' && <Layers size={16} aria-hidden="true" />}
                    {card.id === 'complete_package' && <Sliders size={16} aria-hidden="true" />}
                    {card.id === 'pregen' && <UserCheck size={16} aria-hidden="true" />}
                    <span>{card.title}</span>
                  </span>
                  <span className="hud-badge">{card.badge}</span>
                </div>
                <p className="hud-card-body">{card.description}</p>
              </button>
            ))}
          </div>

          {method === 'pregen' && (
            <div className="hud-panel">
              <h2 className="compendium-section-title">Escolha um Edgerunner Pré-Gerado</h2>
              <div className="hud-grid" style={{ marginTop: '0.85rem' }}>
                {COMPENDIUM.pregenTemplates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    className={`hud-card method-card${selectedPregenId === tpl.id ? ' selected' : ''}`}
                    onClick={() => handleSelectPregen(tpl.id)}
                  >
                    <div className="hud-card-header">
                      <span className="hud-card-title">{tpl.handle}</span>
                      <span className="hud-badge">{tpl.role}</span>
                    </div>
                    <p className="hud-card-body">{tpl.summary}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="hud-panel form-panel">
            <h2 className="compendium-section-title">Identidade &amp; Role</h2>
            <div className="form-grid">
              <label className="form-field">
                <span>Handle (Codinome) *</span>
                <input
                  type="text"
                  placeholder="Ex: V, Lucy, David..."
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                />
              </label>

              <label className="form-field">
                <span>Nome Real (Opcional)</span>
                <input
                  type="text"
                  placeholder="Ex: David Martinez"
                  value={realName}
                  onChange={(e) => setRealName(e.target.value)}
                />
              </label>

              <label className="form-field">
                <span>Role Inicial (Rank 4)</span>
                <select value={role} onChange={(e) => handleSelectRole(e.target.value as RoleName)}>
                  {ALL_ROLE_NAMES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>

              <label className="form-field">
                <span>Pasta / Campanha</span>
                <select value={campaignId} onChange={(e) => setCampaignId(e.target.value)}>
                  <option value="">Sem pasta</option>
                  {campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {roleDef && (
              <div className="role-preview-box">
                <strong>
                  {roleDef.name} — {roleDef.abilityName}:
                </strong>{' '}
                {roleDef.abilitySummary}
              </div>
            )}

            <label className="neuroport-checkbox">
              <input
                type="checkbox"
                checked={includeFreeNeuroport}
                onChange={(e) => setIncludeFreeNeuroport(e.target.checked)}
              />
              <span>
                <Cpu size={15} aria-hidden="true" />
                <strong>Neuroport gratuito na criação</strong> (0 eb · 0 Perda de Humanidade · inclui
                Neural Link, Holophone, Biomonitor, Virtu, HUD, 2 Shard Sockets e Personal Link)
              </span>
            </label>
          </div>
        </div>
      )}

      {/* STEP 2: STATs */}
      {step === 1 && (
        <div className="compendium-stack">
          <div className="hud-banner">
            <div>
              {method === 'complete_package' ? (
                <>
                  <strong>Complete Package:</strong> Distribua exatamente{' '}
                  <strong>{COMPLETE_PACKAGE_STAT_BUDGET} pontos</strong> entre os 10 atributos (mín.{' '}
                  {CREATION_STAT_MIN}, máx. {CREATION_STAT_MAX}). Restantes:{' '}
                  <strong>{statValidation.remaining}</strong>.
                </>
              ) : method === 'edgerunner' ? (
                <>
                  <strong>Edgerunner ({role}):</strong> Role os valores na tabela da Role ou ajuste
                  manualmente entre {CREATION_STAT_MIN} e {CREATION_STAT_MAX}.
                </>
              ) : (
                <>
                  <strong>Template {role}:</strong> Atributos pré-distribuídos ({statValidation.total}{' '}
                  pontos). Você pode manter como está ou ajustar fino abaixo.
                </>
              )}
            </div>

            <div className="header-actions">
              {method === 'edgerunner' && (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setStats(rollEdgerunnerStatsForRole(role))}
                >
                  <Dices size={15} aria-hidden="true" />
                  Rolar Todos (1d10)
                </button>
              )}
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setStats({ ...ROLE_STARTER_PACKAGES[role].stats })}
              >
                Sugestão da Role
              </button>
            </div>
          </div>

          <div className="stat-stepper-grid">
            {STAT_KEYS.map((key) => {
              const def = STAT_DEFINITIONS[key];
              return (
                <article key={key} className="hud-card stat-stepper-card">
                  <div className="hud-card-header">
                    <div>
                      <h3 className="hud-card-title">{key}</h3>
                      <p className="char-role-line">{def.name}</p>
                    </div>
                    {method === 'edgerunner' && (
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Rolar ${key}`}
                        title={`Rolar ${key} na tabela da Role`}
                        onClick={() => rollSingleStat(key)}
                      >
                        <Dices size={14} aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <div className="stepper-control">
                    <button
                      type="button"
                      className="stepper-btn"
                      aria-label={`Diminuir ${key}`}
                      disabled={stats[key] <= CREATION_STAT_MIN}
                      onClick={() => adjustStat(key, -1)}
                    >
                      −
                    </button>
                    <strong className="stepper-value">{stats[key]}</strong>
                    <button
                      type="button"
                      className="stepper-btn"
                      aria-label={`Aumentar ${key}`}
                      disabled={stats[key] >= CREATION_STAT_MAX}
                      onClick={() => adjustStat(key, 1)}
                    >
                      +
                    </button>
                  </div>

                  <p className="compendium-meta">{def.description}</p>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* STEP 3: Skills */}
      {step === 2 && (
        <div className="compendium-stack">
          <div className={`hud-banner${method === 'complete_package' && !skillValidation.isValid ? ' is-error' : ''}`}>
            <div>
              <strong>Orçamento de Perícias:</strong>{' '}
              <strong>
                {skillValidation.pointsSpent}/{COMPLETE_PACKAGE_SKILL_BUDGET}
              </strong>{' '}
              pontos gastos (restantes: <strong>{skillValidation.remaining}</strong>). Perícias
              básicas exigem mín. {CREATION_BASIC_SKILL_MIN}; máx. {CREATION_SKILL_MAX} na criação;
              perícias <strong>(x2)</strong> custam 2 pontos por nível.
            </div>
            <div className="header-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setSkills({ ...ROLE_STARTER_PACKAGES[role].skillLevels })}
              >
                Pacote da Role ({role})
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setSkills(getBaselineSkills())}
              >
                Apenas Básicas
              </button>
            </div>
          </div>

          <div className="toolbar">
            <label className="search-box">
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                aria-label="Buscar perícia"
                placeholder="Buscar perícia por nome ou atributo..."
                value={skillQuery}
                onChange={(e) => setSkillQuery(e.target.value)}
              />
            </label>

            <select
              className="toolbar-select"
              aria-label="Categoria de perícia"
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
              const level = skills[skill.id] ?? 0;
              const min = skill.isBasicSkill ? CREATION_BASIC_SKILL_MIN : 0;
              const baseTotal = stats[skill.stat] + level;
              return (
                <div key={skill.id} className="skill-row-card">
                  <div className="skill-row-info">
                    <strong>
                      {skill.name}
                      {skill.isDoubleCost ? ' (x2)' : ''}
                    </strong>
                    <span className="char-role-line">
                      {skill.stat} ({stats[skill.stat]}) + {level} = Base {baseTotal}
                      {skill.isBasicSkill ? ' · Básica' : ''}
                    </span>
                  </div>

                  <div className="stepper-control compact">
                    <button
                      type="button"
                      className="stepper-btn"
                      aria-label={`Diminuir ${skill.name}`}
                      disabled={level <= min}
                      onClick={() => adjustSkill(skill.id, -1, skill.isBasicSkill)}
                    >
                      −
                    </button>
                    <strong className="stepper-value">{level}</strong>
                    <button
                      type="button"
                      className="stepper-btn"
                      aria-label={`Aumentar ${skill.name}`}
                      disabled={level >= CREATION_SKILL_MAX}
                      onClick={() => adjustSkill(skill.id, 1, skill.isBasicSkill)}
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* STEP 4: Gear, Weapons, Armor & Cyberware */}
      {step === 3 && (
        <div className="compendium-stack">
          {method === 'complete_package' ? (
            <div className={`hud-banner${!budgetValidation.isValid ? ' is-error' : ''}`}>
              <div>
                <strong>Orçamento Equipamentos &amp; Cyberware:</strong>{' '}
                {budgetValidation.gearSpent.toLocaleString('pt-BR')} /{' '}
                {COMPLETE_PACKAGE_GEAR_BUDGET.toLocaleString('pt-BR')} eb (restante:{' '}
                <strong>{budgetValidation.gearRemaining.toLocaleString('pt-BR')} eb</strong>) ·{' '}
                <strong>Estilo/Fashion:</strong>{' '}
                {budgetValidation.fashionSpent.toLocaleString('pt-BR')} /{' '}
                {COMPLETE_PACKAGE_FASHION_BUDGET.toLocaleString('pt-BR')} eb (restante:{' '}
                <strong>{budgetValidation.fashionRemaining.toLocaleString('pt-BR')} eb</strong>)
              </div>
            </div>
          ) : (
            <div className="hud-banner">
              <div>
                <strong>Pacote Inicial ({role}):</strong> Equipamentos e cromos da Role já
                selecionados — marque ou desmarque itens abaixo se quiser personalizar.
              </div>
              <span className="hud-badge">+{TEMPLATE_STARTING_EUROBUCKS} eb</span>
            </div>
          )}

          <div className="compendium-tabs">
            {(
              [
                ['weapons', `Armas (${weaponIds.length})`],
                ['armors', `Armaduras (${armorIds.length})`],
                ['cyberware', `Cyberware (${cyberwareIds.length + (includeFreeNeuroport ? 1 : 0)})`],
                ['gear', `Equipamentos (${gearIds.length})`],
                ['fashion', `Estilo (${fashionIds.length})`],
              ] as Array<[GearPickerTab, string]>
            ).map(([tabId, label]) => (
              <button
                key={tabId}
                type="button"
                className={`compendium-tab${gearTab === tabId ? ' active' : ''}`}
                onClick={() => setGearTab(tabId)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="toolbar">
            <label className="search-box">
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                aria-label="Filtrar itens"
                placeholder="Filtrar itens pelo nome..."
                value={gearQuery}
                onChange={(e) => setGearQuery(e.target.value)}
              />
            </label>
          </div>

          <div className="hud-grid">
            {gearTab === 'weapons' &&
              COMPENDIUM.weapons
                .filter((w) => w.name.toLowerCase().includes(gearQuery.trim().toLowerCase()))
                .map((w) => {
                  const selected = weaponIds.includes(w.id);
                  return (
                    <button
                      key={w.id}
                      type="button"
                      className={`hud-card method-card${selected ? ' selected' : ''}`}
                      onClick={() => toggleSelection(weaponIds, setWeaponIds, w.id)}
                    >
                      <div className="hud-card-header">
                        <span className="hud-card-title">{w.name}</span>
                        <span className="hud-badge">{w.cost.toLocaleString('pt-BR')} eb</span>
                      </div>
                      <p className="compendium-tags">
                        <span>{w.damage}</span>
                        <span>ROF {w.rof}</span>
                        {w.rebuildClass && (
                          <span className="tag-highlight">{w.rebuildClass.toUpperCase()}</span>
                        )}
                      </p>
                    </button>
                  );
                })}

            {gearTab === 'armors' &&
              COMPENDIUM.armors
                .filter((a) => a.name.toLowerCase().includes(gearQuery.trim().toLowerCase()))
                .map((a) => {
                  const selected = armorIds.includes(a.id);
                  return (
                    <button
                      key={a.id}
                      type="button"
                      className={`hud-card method-card${selected ? ' selected' : ''}`}
                      onClick={() => toggleSelection(armorIds, setArmorIds, a.id)}
                    >
                      <div className="hud-card-header">
                        <span className="hud-card-title">{a.name}</span>
                        <span className="hud-badge">{a.cost.toLocaleString('pt-BR')} eb</span>
                      </div>
                      <p className="compendium-tags">
                        <span>{a.isShield ? `${a.shieldHp} HP` : `SP ${a.sp}`}</span>
                        <span>Penalidade {a.armorPenalty}</span>
                      </p>
                    </button>
                  );
                })}

            {gearTab === 'cyberware' &&
              selectableCyberware
                .filter((c) => c.name.toLowerCase().includes(gearQuery.trim().toLowerCase()))
                .map((c) => {
                  const selected = cyberwareIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className={`hud-card method-card${selected ? ' selected' : ''}`}
                      onClick={() => toggleSelection(cyberwareIds, setCyberwareIds, c.id)}
                    >
                      <div className="hud-card-header">
                        <span className="hud-card-title">{c.name}</span>
                        <span className="hud-badge">{c.cost.toLocaleString('pt-BR')} eb</span>
                      </div>
                      <p className="compendium-tags">
                        <span>
                          HL {c.humanityLossDice} ({c.humanityLossAverage})
                        </span>
                        <span>Max HUM -{c.maxHumanityPenalty}</span>
                      </p>
                      <p className="compendium-meta">{c.description}</p>
                    </button>
                  );
                })}

            {gearTab === 'gear' &&
              COMPENDIUM.gear
                .filter((g) => g.name.toLowerCase().includes(gearQuery.trim().toLowerCase()))
                .map((g) => {
                  const selected = gearIds.includes(g.id);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      className={`hud-card method-card${selected ? ' selected' : ''}`}
                      onClick={() => toggleSelection(gearIds, setGearIds, g.id)}
                    >
                      <div className="hud-card-header">
                        <span className="hud-card-title">{g.name}</span>
                        <span className="hud-badge">{g.cost.toLocaleString('pt-BR')} eb</span>
                      </div>
                      <p className="compendium-meta">{g.description}</p>
                    </button>
                  );
                })}

            {gearTab === 'fashion' &&
              FASHION_PRESETS.filter((f) =>
                f.name.toLowerCase().includes(gearQuery.trim().toLowerCase()),
              ).map((f) => {
                const selected = fashionIds.includes(f.id);
                return (
                  <button
                    key={f.id}
                    type="button"
                    className={`hud-card method-card${selected ? ' selected' : ''}`}
                    onClick={() => toggleSelection(fashionIds, setFashionIds, f.id)}
                  >
                    <div className="hud-card-header">
                      <span className="hud-card-title">{f.name}</span>
                      <span className="hud-badge">{f.cost} eb</span>
                    </div>
                    <p className="compendium-meta">{f.description}</p>
                  </button>
                );
              })}
          </div>
        </div>
      )}

      {/* STEP 5: Lifepath */}
      {step === 4 && (
        <LifepathEditor role={role} value={lifepath} onChange={setLifepath} />
      )}

      {/* STEP 6: Final Review */}
      {step === 5 && (
        <div className="compendium-stack">
          {saveError && (
            <div className="hud-banner is-error" role="alert">
              <span>{saveError}</span>
            </div>
          )}

          {(!handle.trim() || !isStatsOk || !isSkillsOk || !isBudgetOk) && (
            <div className="hud-banner is-error">
              <div>
                <strong>Pendências antes de salvar:</strong>
                <ul className="validation-list">
                  {!handle.trim() && <li>Preencha o Handle (codinome) no Passo 1.</li>}
                  {!isStatsOk && (
                    <li>
                      Distribua exatamente {COMPLETE_PACKAGE_STAT_BUDGET} pontos de STAT (faltam{' '}
                      {statValidation.remaining}).
                    </li>
                  )}
                  {!isSkillsOk && (
                    <li>
                      Distribua exatamente {COMPLETE_PACKAGE_SKILL_BUDGET} pontos de Perícia
                      (restantes: {skillValidation.remaining}).
                    </li>
                  )}
                  {!isBudgetOk && (
                    <li>Orçamento de equipamentos ou estilo excedido no Passo 4.</li>
                  )}
                </ul>
              </div>
            </div>
          )}

          <div className="hud-grid">
            <article className="hud-card">
              <div className="hud-card-header">
                <h3 className="hud-card-title">
                  <Shield size={17} aria-hidden="true" />
                  <span>{handle.trim() || 'Sem Codinome'}</span>
                </h3>
                <span className="hud-badge">{role} · Rank 4</span>
              </div>
              <p className="hud-card-body">
                {realName.trim() ? `Nome real: ${realName.trim()} · ` : ''}
                Método: <strong>{METHOD_CARDS.find((m) => m.id === method)?.title}</strong>
              </p>
              <div className="review-stats-grid">
                {STAT_KEYS.map((key) => (
                  <div key={key}>
                    <span>{key}</span>
                    <strong>{stats[key]}</strong>
                  </div>
                ))}
              </div>
            </article>

            <article className="hud-card">
              <div className="hud-card-header">
                <h3 className="hud-card-title">Principais Perícias ({trainedSkillsSummary.length})</h3>
                <span className="hud-badge">{skillValidation.pointsSpent} pts</span>
              </div>
              <p className="compendium-tags">
                {trainedSkillsSummary.slice(0, 14).map((s) => (
                  <span key={s.id}>
                    {s.name} {s.level} (Base {s.base})
                  </span>
                ))}
              </p>
            </article>

            <article className="hud-card">
              <div className="hud-card-header">
                <h3 className="hud-card-title">Armas, Armadura &amp; Cyberware</h3>
                <span className="hud-badge">{startingEurobucks} eb</span>
              </div>
              <p className="compendium-tags">
                {includeFreeNeuroport && <span className="tag-highlight">Neuroport (Grátis)</span>}
                {cyberwareIds.map((id) => (
                  <span key={id}>{cyberwareMap.get(id)?.name}</span>
                ))}
                {weaponIds.map((id) => (
                  <span key={id}>{weaponMap.get(id)?.name}</span>
                ))}
                {armorIds.map((id) => (
                  <span key={id}>{armorMap.get(id)?.name}</span>
                ))}
                {gearIds.map((id) => (
                  <span key={id}>{gearMap.get(id)?.name}</span>
                ))}
                {fashionIds.map((id) => (
                  <span key={id}>{fashionMap.get(id)?.name}</span>
                ))}
              </p>
            </article>

            <article className="hud-card">
              <div className="hud-card-header">
                <h3 className="hud-card-title">Lifepath &amp; Contatos</h3>
                <span className="hud-badge">{lifepath.contacts.length} contatos</span>
              </div>
              <p className="compendium-tags">
                {GENERAL_LIFEPATH_FIELDS.filter((f) => lifepath.general[f.key]).map((f) => (
                  <span key={f.key}>
                    {f.label}: {lifepath.general[f.key]}
                  </span>
                ))}
                {ROLE_LIFEPATH_FIELDS[role]
                  .filter((f) => lifepath.roleFields[f.key])
                  .map((f) => (
                    <span key={f.key} className="tag-highlight">
                      {f.label}: {lifepath.roleFields[f.key]}
                    </span>
                  ))}
              </p>
              {Object.values(lifepath.general).every((v) => !v) &&
                Object.values(lifepath.roleFields).every((v) => !v) && (
                  <p className="compendium-meta">
                    Lifepath em branco — você pode preenchê-lo no Passo 5 ou depois na ficha.
                  </p>
                )}
            </article>
          </div>
        </div>
      )}

      {/* Wizard Footer Controls */}
      <div className="wizard-footer">
        <button
          type="button"
          className="btn-secondary"
          disabled={step === 0}
          onClick={() => setStep((s) => Math.max(0, s - 1) as WizardStep)}
        >
          <ChevronLeft size={16} aria-hidden="true" />
          Voltar
        </button>

        {step < 5 ? (
          <button
            type="button"
            className="btn-primary"
            onClick={() => setStep((s) => Math.min(5, s + 1) as WizardStep)}
          >
            Próximo
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            className="btn-primary"
            disabled={!canSave}
            onClick={handleFinishCreation}
          >
            <Check size={16} aria-hidden="true" />
            {saving ? 'Salvando...' : 'Finalizar e Salvar Ficha'}
          </button>
        )}
      </div>
    </section>
  );
}
