import { useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Dices,
  Search,
  Shield,
  Sliders,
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
import { ALL_ROLE_NAMES, type CharacterCyberwareRecord, type RoleName } from '@db/index';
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
  STAT_DEFINITIONS,
  STAT_KEYS,
  validateCompletePackageStats,
  validateCreationBudgets,
  validateCreationSkills,
  validateCyberwareInstallation,
  type CreationMethod,
  type StatBlock,
  type StatKey,
} from '@rules/index';
import { LifepathEditor } from '@ui/components/LifepathEditor';
import { useDatabase } from '@ui/context/DatabaseContext';

type WizardStep = 0 | 1 | 2 | 3 | 4 | 5;
type GearPickerTab = 'weapons' | 'armors' | 'cyberware' | 'gear' | 'fashion';

const SKILL_CATEGORY_LABELS: Record<SkillCategory, string> = {
  Awareness: 'Consciência (Awareness)',
  Body: 'Corpo (Body)',
  Control: 'Controle (Control)',
  Education: 'Educação (Education)',
  Fighting: 'Combate Corpo a Corpo (Fighting)',
  Performance: 'Performance',
  'Ranged Weapon': 'Armas à Distância (Ranged)',
  Social: 'Social',
  Technique: 'Técnica (Technique)',
};

const WIZARD_STEPS: Array<{ id: WizardStep; label: string }> = [
  { id: 0, label: '1. Método & Perfil' },
  { id: 1, label: '2. Atributos' },
  { id: 2, label: '3. Perícias' },
  { id: 3, label: '4. Equipamentos' },
  { id: 4, label: '5. História (Lifepath)' },
  { id: 5, label: '6. Revisão' },
];

const METHOD_CARDS: Array<{
  id: CreationMethod;
  title: string;
  badge: string;
  description: string;
}> = [
  {
    id: 'edgerunner',
    title: 'Rolar Status',
    badge: 'Tabela 1d10',
    description:
      'Role os 10 atributos na tabela oficial da sua Função (Role) usando 1d10 e monte perícias e equipamentos dentro das regras oficiais.',
  },
  {
    id: 'complete_package',
    title: 'Status Manuais',
    badge: '62 Pontos',
    description:
      'Distribua manualmente exatamente 62 pontos nos 10 atributos (entre 2 e 8), 86 pontos em perícias e 2.550 eb + 800 eb de estilo.',
  },
];

export function CreatorPage() {
  const navigate = useNavigate();
  const { store, ready, revision, notifyMutation } = useDatabase();

  const [step, setStep] = useState<WizardStep>(0);
  const [method, setMethod] = useState<CreationMethod>('edgerunner');
  const [handle, setHandle] = useState('');
  const [realName, setRealName] = useState('');
  const [role, setRole] = useState<RoleName>('Solo');
  const [campaignId, setCampaignId] = useState('');
  const [includeFreeNeuroport, setIncludeFreeNeuroport] = useState(true);

  const [stats, setStats] = useState<Record<StatKey, number>>(() =>
    rollEdgerunnerStatsForRole('Solo'),
  );
  const [skills, setSkills] = useState<Record<string, number>>(() => getBaselineSkills());
  const [weaponIds, setWeaponIds] = useState<string[]>([]);
  const [armorIds, setArmorIds] = useState<string[]>([]);
  const [cyberwareIds, setCyberwareIds] = useState<string[]>([]);
  const [gearIds, setGearIds] = useState<string[]>([]);
  const [fashionIds, setFashionIds] = useState<string[]>([]);
  const [lifepath, setLifepath] = useState<LifepathState>(() => createEmptyLifepathState('Solo'));

  // Filters inside Steps 3 & 4
  const [skillQuery, setSkillQuery] = useState('');
  const [skillCategory, setSkillCategory] = useState<SkillCategory | 'all'>('all');
  const [trainedOnly, setTrainedOnly] = useState(false);
  const [gearTab, setGearTab] = useState<GearPickerTab>('weapons');
  const [gearQuery, setGearQuery] = useState('');
  const [cyberwareError, setCyberwareError] = useState<string | null>(null);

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
  const nonFashionGear = useMemo(
    () => COMPENDIUM.gear.filter((g) => g.category !== 'fashion'),
    [],
  );
  const fashionItems = useMemo(
    () => COMPENDIUM.gear.filter((g) => g.category === 'fashion'),
    [],
  );
  const gearMap = useMemo(() => new Map(COMPENDIUM.gear.map((g) => [g.id, g])), []);

  const selectableCyberware = useMemo(
    () => COMPENDIUM.cyberware.filter((c) => c.id !== 'cemk-neuroport'),
    [],
  );

  // Build simulated CharacterCyberwareRecord[] so official installation & slot rules validate live
  const simulatedCyberware = useMemo<CharacterCyberwareRecord[]>(() => {
    const list: CharacterCyberwareRecord[] = [];
    if (includeFreeNeuroport) {
      const np = cyberwareMap.get('cemk-neuroport');
      if (np) {
        list.push({
          id: 'sim-neuroport',
          characterId: 'draft',
          itemId: np.id,
          name: np.name,
          category: np.category,
          era: '2070s',
          isBorgware: np.isBorgware,
          isFreeCreation: true,
          parentCyberwareId: null,
          optionSlotsUsed: np.optionSlotsUsed,
          optionSlotsProvided: np.optionSlotsProvided,
          humanityLoss: 0,
          maxHumanityPenalty: 0,
          installed: true,
          details: {},
        });
      }
    }
    for (const id of cyberwareIds) {
      const def = cyberwareMap.get(id);
      if (!def) continue;
      list.push({
        id: `sim-${def.id}`,
        characterId: 'draft',
        itemId: def.id,
        name: def.name,
        category: def.category,
        era: '2070s',
        isBorgware: def.isBorgware,
        isFreeCreation: false,
        parentCyberwareId: null,
        optionSlotsUsed: def.optionSlotsUsed,
        optionSlotsProvided: def.optionSlotsProvided,
        humanityLoss: def.humanityLossAverage,
        maxHumanityPenalty: def.maxHumanityPenalty,
        installed: true,
        details: {},
      });
    }
    return list;
  }, [includeFreeNeuroport, cyberwareIds, cyberwareMap]);

  // Derived rules & validations
  const statValidation = useMemo(() => validateCompletePackageStats(stats), [stats]);
  const skillValidation = useMemo(() => validateCreationSkills(skills), [skills]);

  const { gearSpent, fashionSpent, extraHumanityLoss, highestArmorPenalty } = useMemo(() => {
    let gCost = 0;
    let hl = 0;
    let worstArmorPen = 0;
    for (const id of weaponIds) gCost += weaponMap.get(id)?.cost ?? 0;
    for (const id of armorIds) {
      const arm = armorMap.get(id);
      if (arm) {
        gCost += arm.cost;
        if (!arm.isShield && arm.armorPenalty < worstArmorPen) {
          worstArmorPen = arm.armorPenalty;
        }
      }
    }
    for (const id of gearIds) gCost += gearMap.get(id)?.cost ?? 0;
    for (const id of cyberwareIds) {
      const cw = cyberwareMap.get(id);
      if (cw) {
        gCost += cw.cost;
        hl += cw.humanityLossAverage;
      }
    }

    let fCost = 0;
    for (const id of fashionIds) fCost += gearMap.get(id)?.cost ?? 0;

    return {
      gearSpent: gCost,
      fashionSpent: fCost,
      extraHumanityLoss: hl,
      highestArmorPenalty: worstArmorPen,
    };
  }, [weaponIds, armorIds, gearIds, cyberwareIds, fashionIds, weaponMap, armorMap, gearMap, cyberwareMap]);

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
    const baseHumanity = stats.EMP * 10;
    return computeCharacterDerived({
      stats: statBlock,
      currentHp: 999,
      currentHumanity: baseHumanity - extraHumanityLoss,
      cyberware: simulatedCyberware,
      armorPenalty: highestArmorPenalty,
    });
  }, [statBlock, stats.EMP, extraHumanityLoss, simulatedCyberware, highestArmorPenalty]);

  const startingEurobucks = Math.max(0, budgetValidation.gearRemaining);

  const isStatsOk = isCreationStatsValid(method, stats);
  const isSkillsOk = skillValidation.isValid;
  const isBudgetOk = budgetValidation.isValid;
  const canSave = Boolean(ready && handle.trim() && isStatsOk && isSkillsOk && isBudgetOk && !saving);

  function handleSelectMethod(nextMethod: CreationMethod) {
    setMethod(nextMethod);
    if (nextMethod === 'edgerunner') {
      setStats(rollEdgerunnerStatsForRole(role));
    } else {
      // Neutral 62-point starting distribution (all 6s except 2 stats at 7 -> 62 pts)
      setStats({
        INT: 6,
        REF: 7,
        DEX: 6,
        TECH: 6,
        COOL: 6,
        WILL: 6,
        LUCK: 6,
        MOVE: 6,
        BODY: 7,
        EMP: 6,
      });
    }
  }

  function handleSelectRole(nextRole: RoleName) {
    setRole(nextRole);
    setLifepath((prev) => {
      const nextRoleFields: Record<string, string> = {};
      for (const f of ROLE_LIFEPATH_FIELDS[nextRole]) {
        nextRoleFields[f.key] = prev.roleFields[f.key] ?? '';
      }
      return { ...prev, roleFields: nextRoleFields };
    });
    if (method === 'edgerunner') {
      setStats(rollEdgerunnerStatsForRole(nextRole));
    }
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

  function handleToggleCyberware(defId: string) {
    setCyberwareError(null);
    if (cyberwareIds.includes(defId)) {
      setCyberwareIds((prev) => prev.filter((item) => item !== defId));
      return;
    }
    const def = cyberwareMap.get(defId);
    if (!def) return;
    const validation = validateCyberwareInstallation(simulatedCyberware, def, {
      baseBody: stats.BODY,
    });
    if (!validation.allowed) {
      setCyberwareError(validation.reason ?? 'Pré-requisito de Cyberware não atendido.');
      return;
    }
    setCyberwareIds((prev) => [...prev, defId]);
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
            details: {
              damage: w.damage,
              rof: w.rof,
              skillId: w.skillId,
              isExotic: w.category === 'exotic',
            },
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
            details: { cost: g.cost, description: g.description },
          })),
        ...fashionIds
          .map((id) => gearMap.get(id))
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
            details: { cost: f.cost, description: f.description },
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
          <h1 className="page-title">Criador de Personagens</h1>
          <p className="page-subtitle">
            Monte seu Edgerunner (Mercenário) passo a passo seguindo todas as regras e restrições
            oficiais de atributos, perícias, equipamentos e implantes.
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
          <span>Vida Máx. (HP)</span>
          <strong>{derived.maxHp}</strong>
        </div>
        <div>
          <span>Ferido Grave</span>
          <strong>{derived.seriouslyWoundedThreshold}</strong>
        </div>
        <div>
          <span>Teste de Morte</span>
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
          <span>Eurobucks (eb)</span>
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
                    {card.id === 'edgerunner' ? (
                      <Dices size={16} aria-hidden="true" />
                    ) : (
                      <Sliders size={16} aria-hidden="true" />
                    )}
                    <span>{card.title}</span>
                  </span>
                  <span className="hud-badge">{card.badge}</span>
                </div>
                <p className="hud-card-body">{card.description}</p>
              </button>
            ))}
          </div>

          <div className="hud-panel form-panel">
            <h2 className="compendium-section-title">Identidade &amp; Função (Role)</h2>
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
                <span>Função Inicial — Role (Nível 4)</span>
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
                <strong>Neuroport gratuito na criação</strong> (0 eb · 0 Perda de Humanidade ·
                inclui Neural Link, Holofone, Biomonitor, Virtu, HUD, 2 Soquetes de Chip e Personal
                Link)
              </span>
            </label>
          </div>
        </div>
      )}

      {/* STEP 2: STATs */}
      {step === 1 && (
        <div className="compendium-stack">
          <div className={`hud-banner${!isStatsOk ? ' is-error' : ''}`}>
            <div>
              {method === 'complete_package' ? (
                <>
                  <strong>Status Manuais:</strong> Distribua exatamente{' '}
                  <strong>{COMPLETE_PACKAGE_STAT_BUDGET} pontos</strong> entre os 10 atributos (mín.{' '}
                  {CREATION_STAT_MIN}, máx. {CREATION_STAT_MAX}). Restantes:{' '}
                  <strong>{statValidation.remaining}</strong>.
                </>
              ) : (
                <>
                  <strong>Rolar Status ({role}):</strong> Role os valores na tabela oficial da sua
                  Função (1d10) ou ajuste dentro dos limites ({CREATION_STAT_MIN} a{' '}
                  {CREATION_STAT_MAX}).
                </>
              )}
            </div>

            {method === 'edgerunner' && (
              <div className="header-actions">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setStats(rollEdgerunnerStatsForRole(role))}
                >
                  <Dices size={15} aria-hidden="true" />
                  Rolar Todos (1d10)
                </button>
              </div>
            )}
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
                        title={`Rolar ${key} na tabela da Função`}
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
          <div className={`hud-banner${!skillValidation.isValid ? ' is-error' : ''}`}>
            <div>
              <strong>Orçamento de Perícias:</strong>{' '}
              <strong>
                {skillValidation.pointsSpent}/{COMPLETE_PACKAGE_SKILL_BUDGET}
              </strong>{' '}
              pontos gastos (restantes: <strong>{skillValidation.remaining}</strong>). As 13
              perícias básicas exigem mínimo {CREATION_BASIC_SKILL_MIN}; máximo {CREATION_SKILL_MAX}{' '}
              na criação; perícias <strong>(x2)</strong> custam 2 pontos por nível.
            </div>
            <div className="header-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setSkills(getBaselineSkills())}
              >
                Resetar para Básicas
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
              {(Object.keys(SKILL_CATEGORY_LABELS) as SkillCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {SKILL_CATEGORY_LABELS[cat]}
                </option>
              ))}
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
          <div className={`hud-banner${!budgetValidation.isValid ? ' is-error' : ''}`}>
            <div>
              <strong>Orçamento Equipamentos &amp; Cyberware:</strong>{' '}
              {budgetValidation.gearSpent.toLocaleString('pt-BR')} /{' '}
              {COMPLETE_PACKAGE_GEAR_BUDGET.toLocaleString('pt-BR')} eb (restante:{' '}
              <strong>{budgetValidation.gearRemaining.toLocaleString('pt-BR')} eb</strong>) ·{' '}
              <strong>Estilo (Fashion):</strong>{' '}
              {budgetValidation.fashionSpent.toLocaleString('pt-BR')} /{' '}
              {COMPLETE_PACKAGE_FASHION_BUDGET.toLocaleString('pt-BR')} eb (restante:{' '}
              <strong>{budgetValidation.fashionRemaining.toLocaleString('pt-BR')} eb</strong>)
            </div>
          </div>

          {cyberwareError && (
            <div className="hud-banner is-error" role="alert">
              <span>{cyberwareError}</span>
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
                  const check = selected
                    ? { allowed: true }
                    : validateCyberwareInstallation(simulatedCyberware, c, {
                        baseBody: stats.BODY,
                      });
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className={`hud-card method-card${selected ? ' selected' : ''}`}
                      disabled={!selected && !check.allowed}
                      onClick={() => handleToggleCyberware(c.id)}
                    >
                      <div className="hud-card-header">
                        <span className="hud-card-title">{c.name}</span>
                        <span className="hud-badge">{c.cost.toLocaleString('pt-BR')} eb</span>
                      </div>
                      <p className="compendium-tags">
                        <span>
                          Perda HUM {c.humanityLossDice} ({c.humanityLossAverage})
                        </span>
                        <span>HUM Máx -{c.maxHumanityPenalty}</span>
                      </p>
                      <p className="compendium-meta">{c.description}</p>
                      {!selected && !check.allowed && (
                        <p className="char-role-line">{check.reason}</p>
                      )}
                    </button>
                  );
                })}

            {gearTab === 'gear' &&
              nonFashionGear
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
              fashionItems
                .filter((f) => f.name.toLowerCase().includes(gearQuery.trim().toLowerCase()))
                .map((f) => {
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
                      Distribua exatamente {COMPLETE_PACKAGE_STAT_BUDGET} pontos de atributos
                      (restantes: {statValidation.remaining}).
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
                <span className="hud-badge">{role} · Nível 4</span>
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
                  <span key={id}>{gearMap.get(id)?.name}</span>
                ))}
              </p>
            </article>

            <article className="hud-card">
              <div className="hud-card-header">
                <h3 className="hud-card-title">História (Lifepath) &amp; Contatos</h3>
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
                    História em branco — você pode preenchê-la no Passo 5 ou depois na ficha.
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
