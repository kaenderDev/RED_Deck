import { useMemo, useState } from 'react';
import {
  Activity,
  Crosshair,
  Dices,
  Flame,
  HeartPulse,
  RotateCcw,
  Shield,
  Skull,
  Trash2,
  Zap,
} from 'lucide-react';
import { COMPENDIUM, type CriticalInjuryDefinition } from '@data/index';
import type {
  CharacterCyberwareRecord,
  CharacterInjuryRecord,
  CharacterItemRecord,
  InjuryLocation,
  InjuryStatus,
} from '@db/types';
import {
  calculateIncomingDamage,
  canTriggerSmartSecondAttempt,
  computeWeapon2077Modifiers,
  parseDamageDice,
  rollCriticalInjury,
  TECH_CHARGE_MAX_ROUNDS,
  type ActiveInjuryPenalties,
  type DerivedCharacterMetrics,
  type InterlockCheckResult,
} from '@rules/index';

export interface WeaponAttackOptions {
  ricochetShot: boolean;
  techCharged: boolean;
  targetDv?: number;
}

interface CombatSheetTabProps {
  currentHp: number;
  derived: DerivedCharacterMetrics;
  injuryPenalties: ActiveInjuryPenalties;
  deathSaveRollCount: number;
  damageDeflection: number;
  aimedShot: boolean;
  cyberware: CharacterCyberwareRecord[];
  weapons: CharacterItemRecord[];
  armors: CharacterItemRecord[];
  injuries: CharacterInjuryRecord[];
  lastAttackCheck: { weaponId: string; result: InterlockCheckResult } | null;
  firstAidBase: number;
  paramedicBase: number;
  onApplyDamage: (params: {
    hpDamage: number;
    ablation: number;
    targetArmorId: string | null;
    summary: string;
  }) => Promise<void>;
  onRepairArmor: (armorId: string) => Promise<void>;
  onHealRestDay: () => Promise<void>;
  onUpdateAmmo: (itemId: string, nextAmmo: number, ammoType?: string) => Promise<void>;
  onAttackWeapon: (item: CharacterItemRecord, options?: WeaponAttackOptions) => void;
  onSmartSecondAttempt: (item: CharacterItemRecord, targetDv?: number) => void;
  onDamageWeapon: (item: CharacterItemRecord, diceFormula: string, techCharged?: boolean) => void;
  onAddInjury: (injury: CriticalInjuryDefinition) => Promise<void>;
  onUpdateInjuryStatus: (injuryId: string, status: InjuryStatus) => Promise<void>;
  onRemoveInjury: (injuryId: string) => Promise<void>;
  onRollStabilize: (skillName: string, totalBase: number, dv: number) => void;
  onRollDeathSave: () => void;
  onResetDeathSaveCount: () => void;
}

const AMMO_TYPES = ['Padrão', 'Armor-Piercing', 'Improved Smart', 'Expansive', 'Incendiary'];

const INJURY_STATUS_LABELS: Record<InjuryStatus, string> = {
  active: 'Ativo',
  quick_fixed: 'Quick Fix',
  treated: 'Tratado',
};

export function CombatSheetTab({
  currentHp,
  derived,
  injuryPenalties,
  deathSaveRollCount,
  damageDeflection,
  aimedShot,
  cyberware,
  weapons,
  armors,
  injuries,
  lastAttackCheck,
  firstAidBase,
  paramedicBase,
  onApplyDamage,
  onRepairArmor,
  onHealRestDay,
  onUpdateAmmo,
  onAttackWeapon,
  onSmartSecondAttempt,
  onDamageWeapon,
  onAddInjury,
  onUpdateInjuryStatus,
  onRemoveInjury,
  onRollStabilize,
  onRollDeathSave,
  onResetDeathSaveCount,
}: CombatSheetTabProps) {
  const [rawDamage, setRawDamage] = useState('14');
  const [location, setLocation] = useState<InjuryLocation>('body');
  const [aimedHead, setAimedHead] = useState(false);
  const [halfSp, setHalfSp] = useState(false);
  const [armorPiercing, setArmorPiercing] = useState(false);
  const [ignoreArmor, setIgnoreArmor] = useState(false);
  const [useDeflection, setUseDeflection] = useState(damageDeflection > 0);
  const [manualInjuryId, setManualInjuryId] = useState(COMPENDIUM.criticalInjuries[0].id);

  // Per-weapon 2070s state (Ricochet toggle, Tech Charge rounds 0..20, optional target DV for Smart 2nd attempt)
  const [ricochetMap, setRicochetMap] = useState<Record<string, boolean>>({});
  const [techChargeRounds, setTechChargeRounds] = useState<Record<string, number>>({});
  const [targetDvInput, setTargetDvInput] = useState('15');

  const primaryArmor = useMemo(() => {
    const equipped = armors.filter((a) => a.equipped && !a.details.isShield);
    if (equipped.length === 0) return null;
    return equipped.reduce((best, item) =>
      (item.spCurrent ?? item.spMax ?? 0) > (best.spCurrent ?? best.spMax ?? 0) ? item : best,
    );
  }, [armors]);

  const currentSp = primaryArmor ? (primaryArmor.spCurrent ?? primaryArmor.spMax ?? 0) : 0;

  const damagePreview = useMemo(
    () =>
      calculateIncomingDamage({
        rawDamage: Number(rawDamage) || 0,
        armorSp: currentSp,
        location,
        aimedHead: location === 'head' && aimedHead,
        halfSp,
        armorPiercing,
        ignoreArmor,
        damageDeflection: useDeflection ? damageDeflection : 0,
        hasCrackedSkull: injuryPenalties.hasCrackedSkull,
      }),
    [
      rawDamage,
      currentSp,
      location,
      aimedHead,
      halfSp,
      armorPiercing,
      ignoreArmor,
      useDeflection,
      damageDeflection,
      injuryPenalties.hasCrackedSkull,
    ],
  );

  const totalDeathSavePenalty = injuryPenalties.baseDeathSavePenalty + deathSaveRollCount;
  const parsedTargetDv = targetDvInput.trim() === '' ? undefined : Number(targetDvInput);

  async function handleConfirmDamage() {
    const summary =
      damagePreview.finalHpDamage > 0
        ? `Recebeu ${damagePreview.finalHpDamage} de dano no HP${
            damagePreview.ablation > 0 ? ` (Armadura -${damagePreview.ablation} SP)` : ''
          }.`
        : 'A armadura absorveu todo o dano!';
    await onApplyDamage({
      hpDamage: damagePreview.finalHpDamage,
      ablation: damagePreview.ablation,
      targetArmorId: primaryArmor?.id ?? null,
      summary,
    });
  }

  async function handleRollAndAddInjury(loc: InjuryLocation) {
    const rolled = rollCriticalInjury(loc);
    if (rolled.injury) {
      await onAddInjury(rolled.injury);
    }
  }

  async function handleAddManualInjury() {
    const def = COMPENDIUM.criticalInjuries.find((i) => i.id === manualInjuryId);
    if (def) {
      await onAddInjury(def);
    }
  }

  function handleFireWeapon(weapon: CharacterItemRecord, ricochetShot: boolean, isTechCharged: boolean) {
    onAttackWeapon(weapon, {
      ricochetShot,
      techCharged: isTechCharged,
      targetDv: parsedTargetDv !== undefined && !Number.isNaN(parsedTargetDv) ? parsedTargetDv : undefined,
    });
    if (isTechCharged) {
      // Firing discharges a charged Tech weapon
      setTechChargeRounds((prev) => ({ ...prev, [weapon.id]: 0 }));
    }
  }

  return (
    <div className="compendium-stack">
      {/* Damage Calculator & Armor Ablation */}
      <div className="hud-grid">
        <article className="hud-panel form-panel" style={{ marginBottom: 0 }}>
          <div className="hud-card-header">
            <h2 className="compendium-section-title">
              <Shield size={16} aria-hidden="true" /> Aplicar Dano &amp; Ablação
            </h2>
            <span className="hud-badge">
              {primaryArmor ? `${primaryArmor.name} · SP ${currentSp}` : 'Sem Armadura (SP 0)'}
            </span>
          </div>

          <div className="form-grid">
            <label className="form-field">
              <span>Dano Bruto Recebido</span>
              <input
                type="number"
                min={0}
                aria-label="Dano bruto recebido"
                value={rawDamage}
                onChange={(e) => setRawDamage(e.target.value)}
              />
            </label>

            <label className="form-field">
              <span>Local Atingido</span>
              <select
                value={location}
                onChange={(e) => {
                  const next = e.target.value as InjuryLocation;
                  setLocation(next);
                  setAimedHead(next === 'head');
                }}
              >
                <option value="body">Corpo</option>
                <option value="head">
                  Cabeça ({injuryPenalties.hasCrackedSkull ? '×3 Cracked Skull' : '×2 Mirado'})
                </option>
              </select>
            </label>
          </div>

          <div className="combat-flags-grid">
            <label className="inline-check">
              <input
                type="checkbox"
                checked={halfSp}
                onChange={(e) => setHalfSp(e.target.checked)}
              />
              <span>Melee / Tech Carregada (½ SP)</span>
            </label>
            <label className="inline-check">
              <input
                type="checkbox"
                checked={armorPiercing}
                onChange={(e) => setArmorPiercing(e.target.checked)}
              />
              <span>Munição AP (-2 SP ablação)</span>
            </label>
            <label className="inline-check">
              <input
                type="checkbox"
                checked={ignoreArmor}
                onChange={(e) => setIgnoreArmor(e.target.checked)}
              />
              <span>Ignora Armadura</span>
            </label>
            {damageDeflection > 0 && (
              <label className="inline-check">
                <input
                  type="checkbox"
                  checked={useDeflection}
                  onChange={(e) => setUseDeflection(e.target.checked)}
                />
                <span>Damage Deflection (-{damageDeflection})</span>
              </label>
            )}
          </div>

          <div className="derived-strip" style={{ marginBottom: 0 }}>
            <div>
              <span>SP Efetiva</span>
              <strong>{damagePreview.effectiveSp}</strong>
            </div>
            <div>
              <span>Dano no HP</span>
              <strong>-{damagePreview.finalHpDamage}</strong>
            </div>
            <div>
              <span>Ablação SP</span>
              <strong>-{damagePreview.ablation}</strong>
            </div>
            <div>
              <span>HP Resultante</span>
              <strong>{Math.max(0, currentHp - damagePreview.finalHpDamage)}</strong>
            </div>
          </div>

          <div className="form-actions">
            {primaryArmor && (primaryArmor.spCurrent ?? 0) < (primaryArmor.spMax ?? 0) && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => void onRepairArmor(primaryArmor.id)}
              >
                <RotateCcw size={14} aria-hidden="true" />
                Reparar SP ({primaryArmor.spMax})
              </button>
            )}
            <button type="button" className="btn-primary" onClick={() => void handleConfirmDamage()}>
              <Activity size={15} aria-hidden="true" />
              Aplicar Dano
            </button>
          </div>
        </article>

        {/* Stabilization, Healing & Death Saves */}
        <article className="hud-panel form-panel" style={{ marginBottom: 0 }}>
          <div className="hud-card-header">
            <h2 className="compendium-section-title">
              <HeartPulse size={16} aria-hidden="true" /> Trauma, Estabilização &amp; Death Save
            </h2>
            <span className="hud-badge">{derived.wound.label}</span>
          </div>

          <div className="derived-strip" style={{ marginBottom: 0 }}>
            <div>
              <span>HP Atual</span>
              <strong>
                {derived.currentHp}/{derived.maxHp}
              </strong>
            </div>
            <div>
              <span>DV Estabilizar</span>
              <strong>{derived.wound.stabilizationDv ? `DV${derived.wound.stabilizationDv}` : 'Ileso'}</strong>
            </div>
            <div>
              <span>Death Save</span>
              <strong>&lt; {derived.deathSave}</strong>
            </div>
            <div>
              <span>Penalidade DS</span>
              <strong>+{totalDeathSavePenalty}</strong>
            </div>
          </div>

          <div className="header-actions">
            {derived.wound.stabilizationDv !== null && (
              <>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() =>
                    onRollStabilize(
                      `Estabilizar (First Aid vs DV${derived.wound.stabilizationDv})`,
                      firstAidBase,
                      derived.wound.stabilizationDv!,
                    )
                  }
                >
                  <Dices size={14} aria-hidden="true" />
                  First Aid (Base {firstAidBase})
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() =>
                    onRollStabilize(
                      `Estabilizar (Paramedic vs DV${derived.wound.stabilizationDv})`,
                      paramedicBase,
                      derived.wound.stabilizationDv!,
                    )
                  }
                >
                  <Dices size={14} aria-hidden="true" />
                  Paramedic (Base {paramedicBase})
                </button>
              </>
            )}

            <button
              type="button"
              className="btn-secondary"
              disabled={derived.currentHp >= derived.maxHp}
              onClick={() => void onHealRestDay()}
            >
              Descansar 1 Dia (+{derived.effectiveStats.BODY} HP)
            </button>
          </div>

          <div className="header-actions">
            <button type="button" className="btn-primary" onClick={onRollDeathSave}>
              <Skull size={14} aria-hidden="true" />
              Rolar Death Save (+{totalDeathSavePenalty})
            </button>
            {deathSaveRollCount > 0 && (
              <button
                type="button"
                className="btn-secondary"
                onClick={onResetDeathSaveCount}
              >
                Zerar Testes (+{deathSaveRollCount})
              </button>
            )}
          </div>
        </article>
      </div>

      {/* Equipped Weapons, Ammo & 2070s Power/Smart/Tech Mechanics */}
      <div className="hud-panel form-panel" style={{ marginBottom: 0 }}>
        <div className="hud-card-header">
          <h2 className="compendium-section-title">
            <Crosshair size={16} aria-hidden="true" /> Armas, Munição &amp; Rebuilds 2070s ({weapons.length})
          </h2>
          <label className="inline-check" style={{ gap: '0.4rem' }}>
            <span>DV do Alvo:</span>
            <input
              type="number"
              className="char-folder-select"
              style={{ width: '72px' }}
              aria-label="DV do alvo para ataque"
              value={targetDvInput}
              onChange={(e) => setTargetDvInput(e.target.value)}
            />
          </label>
        </div>

        {weapons.length === 0 ? (
          <p className="compendium-meta">Nenhuma arma cadastrada no inventário desta ficha.</p>
        ) : (
          <div className="hud-grid">
            {weapons.map((weapon) => {
              const damageFormula =
                typeof weapon.details.damage === 'string' ? weapon.details.damage : '3d6';
              const ammoMax = weapon.ammoMax;
              const ammoCurrent = weapon.ammoCurrent ?? ammoMax ?? 0;
              const parsed = parseDamageDice(damageFormula);

              const isPower = weapon.rebuildType === 'power';
              const isSmart = weapon.rebuildType === 'smart';
              const isTech = weapon.rebuildType === 'tech';

              const ricochetActive = Boolean(ricochetMap[weapon.id]);
              const chargeLeft = techChargeRounds[weapon.id] ?? 0;
              const isTechCharged = isTech && chargeLeft > 0;

              const mod2077 = computeWeapon2077Modifiers({
                weapon,
                cyberware,
                aimedShot,
                ricochetShot: ricochetActive,
                techCharged: isTechCharged,
              });

              const smartRetryEligible =
                mod2077.canUseSmartSecondAttempt &&
                lastAttackCheck?.weaponId === weapon.id &&
                canTriggerSmartSecondAttempt(
                  lastAttackCheck.result,
                  parsedTargetDv !== undefined && !Number.isNaN(parsedTargetDv)
                    ? parsedTargetDv
                    : null,
                );

              return (
                <article key={weapon.id} className="hud-card">
                  <div className="hud-card-header">
                    <div>
                      <h3 className="hud-card-title">
                        {weapon.name}
                        {weapon.isHomebrew ? ' · Homebrew' : ''}
                      </h3>
                      <p className="char-role-line">
                        {damageFormula} · ROF {mod2077.effectiveRof}
                        {isTechCharged ? ' (Carregada)' : ''}
                        {weapon.rebuildType !== 'none'
                          ? ` · ${weapon.rebuildType.toUpperCase()}`
                          : ''}
                      </p>
                    </div>
                    <span className="hud-badge">{parsed.diceCount}d6</span>
                  </div>

                  {/* 2070s Power / Smart / Tech Controls */}
                  {weapon.rebuildType !== 'none' && (
                    <div className="ammo-controls">
                      {isPower && (
                        <label className="inline-check">
                          <input
                            type="checkbox"
                            checked={ricochetActive}
                            onChange={(e) =>
                              setRicochetMap((prev) => ({
                                ...prev,
                                [weapon.id]: e.target.checked,
                              }))
                            }
                          />
                          <span>
                            Ricochet Shot ({aimedShot ? 'ignora -4 em Tiro Mirado' : '-4 ataque'}) ·
                            +5 Crítico
                          </span>
                        </label>
                      )}

                      {isTech && (
                        <div className="header-actions" style={{ alignItems: 'center' }}>
                          <button
                            type="button"
                            className={isTechCharged ? 'btn-primary' : 'btn-secondary'}
                            style={{ padding: '0.32rem 0.65rem', fontSize: '0.76rem' }}
                            onClick={() =>
                              setTechChargeRounds((prev) => ({
                                ...prev,
                                [weapon.id]: isTechCharged ? 0 : TECH_CHARGE_MAX_ROUNDS,
                              }))
                            }
                          >
                            <Zap size={13} aria-hidden="true" />
                            {isTechCharged
                              ? `Carregada (${chargeLeft}/${TECH_CHARGE_MAX_ROUNDS} rd)`
                              : 'Carregar Tech (Move Action)'}
                          </button>
                          {isTechCharged && (
                            <button
                              type="button"
                              className="ip-upgrade-btn"
                              onClick={() =>
                                setTechChargeRounds((prev) => ({
                                  ...prev,
                                  [weapon.id]: Math.max(0, (prev[weapon.id] ?? 0) - 1),
                                }))
                              }
                            >
                              -1 Rodada
                            </button>
                          )}
                        </div>
                      )}

                      {isSmart && mod2077.canUseSmartSecondAttempt && (
                        <div className="header-actions">
                          <button
                            type="button"
                            className={smartRetryEligible ? 'btn-primary' : 'btn-secondary'}
                            style={{ padding: '0.32rem 0.65rem', fontSize: '0.76rem' }}
                            aria-label={`Segunda tentativa Smart de ${weapon.name}`}
                            onClick={() =>
                              onSmartSecondAttempt(
                                weapon,
                                parsedTargetDv !== undefined && !Number.isNaN(parsedTargetDv)
                                  ? parsedTargetDv
                                  : undefined,
                              )
                            }
                          >
                            <Dices size={13} aria-hidden="true" />
                            2ª Tentativa Smart (14 + 1d10)
                            {smartRetryEligible ? ' · Disponível!' : ''}
                          </button>
                        </div>
                      )}

                      {mod2077.notes.length > 0 && (
                        <p className="compendium-meta">{mod2077.notes.join(' · ')}</p>
                      )}
                    </div>
                  )}

                  {ammoMax !== null && (
                    <div className="ammo-controls">
                      <div className="hud-card-header">
                        <span className="char-role-line">
                          Munição: <strong>{ammoCurrent}/{ammoMax}</strong>
                        </span>
                        <select
                          className="char-folder-select"
                          style={{ maxWidth: '155px' }}
                          aria-label={`Tipo de munição de ${weapon.name}`}
                          value={weapon.ammoType ?? 'Padrão'}
                          onChange={(e) =>
                            void onUpdateAmmo(weapon.id, ammoCurrent, e.target.value)
                          }
                        >
                          {AMMO_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="header-actions">
                        <button
                          type="button"
                          className="ip-upgrade-btn"
                          disabled={ammoCurrent < 1}
                          onClick={() => void onUpdateAmmo(weapon.id, Math.max(0, ammoCurrent - 1))}
                        >
                          -1 Tiro
                        </button>
                        <button
                          type="button"
                          className="ip-upgrade-btn"
                          disabled={ammoCurrent < 3 || isTechCharged}
                          onClick={() => void onUpdateAmmo(weapon.id, Math.max(0, ammoCurrent - 3))}
                        >
                          -3 Rajada
                        </button>
                        <button
                          type="button"
                          className="ip-upgrade-btn"
                          disabled={ammoCurrent < 10 || isTechCharged}
                          onClick={() => void onUpdateAmmo(weapon.id, Math.max(0, ammoCurrent - 10))}
                        >
                          -10 Autofire
                        </button>
                        <button
                          type="button"
                          className="ip-upgrade-btn"
                          disabled={ammoCurrent >= ammoMax}
                          onClick={() => void onUpdateAmmo(weapon.id, ammoMax)}
                        >
                          Recarregar
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="form-actions">
                    <button
                      type="button"
                      className="btn-secondary"
                      aria-label={`Atacar com ${weapon.name}`}
                      onClick={() => handleFireWeapon(weapon, ricochetActive, isTechCharged)}
                    >
                      <Dices size={14} aria-hidden="true" />
                      Atacar
                      {mod2077.totalModifier !== 0
                        ? ` (${mod2077.totalModifier > 0 ? `+${mod2077.totalModifier}` : mod2077.totalModifier})`
                        : ''}
                    </button>
                    <button
                      type="button"
                      className="btn-primary"
                      aria-label={`Rolar dano de ${weapon.name}`}
                      onClick={() => onDamageWeapon(weapon, damageFormula, isTechCharged)}
                    >
                      <Flame size={14} aria-hidden="true" />
                      Dano ({damageFormula}
                      {isTechCharged ? ' · ½ SP' : ''})
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Active Critical Injuries */}
      <div className="hud-panel form-panel" style={{ marginBottom: 0 }}>
        <div className="hud-card-header">
          <h2 className="compendium-section-title">
            Ferimentos Críticos ({injuries.filter((i) => i.status !== 'treated').length} ativos)
          </h2>
          <div className="header-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => void handleRollAndAddInjury('body')}
            >
              <Dices size={14} aria-hidden="true" />
              + Rolar Corpo (2d6)
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => void handleRollAndAddInjury('head')}
            >
              <Dices size={14} aria-hidden="true" />
              + Rolar Cabeça (2d6)
            </button>
          </div>
        </div>

        <div className="inline-form-row">
          <select
            className="toolbar-select"
            style={{ flex: 1 }}
            aria-label="Escolher ferimento crítico manualmente"
            value={manualInjuryId}
            onChange={(e) => setManualInjuryId(e.target.value)}
          >
            {COMPENDIUM.criticalInjuries.map((inj) => (
              <option key={inj.id} value={inj.id}>
                [{inj.location === 'head' ? 'Cabeça' : 'Corpo'} · {inj.roll}] {inj.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn-primary"
            onClick={() => void handleAddManualInjury()}
          >
            Adicionar
          </button>
        </div>

        {injuries.length === 0 ? (
          <p className="compendium-meta">Nenhum ferimento crítico registrado.</p>
        ) : (
          <div className="hud-grid">
            {injuries.map((injury) => (
              <article key={injury.id} className="hud-card">
                <div className="hud-card-header">
                  <div>
                    <h3 className="hud-card-title">{injury.name}</h3>
                    <p className="char-role-line">
                      {injury.location === 'head' ? 'Cabeça' : 'Corpo'} ·{' '}
                      {INJURY_STATUS_LABELS[injury.status]}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="icon-btn danger"
                    aria-label={`Remover ferimento ${injury.name}`}
                    onClick={() => void onRemoveInjury(injury.id)}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>

                <p className="hud-card-body">{injury.effectSummary}</p>

                <div className="header-actions">
                  {(['active', 'quick_fixed', 'treated'] as InjuryStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      className={injury.status === st ? 'btn-primary' : 'btn-secondary'}
                      style={{ padding: '0.35rem 0.6rem', fontSize: '0.75rem' }}
                      onClick={() => void onUpdateInjuryStatus(injury.id, st)}
                    >
                      {INJURY_STATUS_LABELS[st]}
                    </button>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
